# Melderprüfung: Klickfolge, Menü, Symbole, Filter, Zusammenfassungen

Auftrag vom 13.12.2026 (Timon), Branch `feature/melderpruefung` (baut auf `feature/liste-12-12` auf).

## Auftrag (wörtlich)
„Passe die Prüfung der Melder allgemein an:
- Die Vorauswahl zum Abhaken soll wegfallen und stattdessen in dem Rechtsklick-Menü zu finden sein.
- Beim Abhaken der Melder soll bei einem einfachen Klick umgeschaltet werden ‚geprüft – Mangel – nicht möglich – offen‘.
- Beim Eintragen von nicht möglich oder Mangel über Rechtsklick möchte ich dazu einen Kommentar abgeben können, wie es jetzt bei einem Mangel ist. Bei Eintragungen über einfachen Klick möchte ich kein Popup mehr haben und dann im Nachhinein über Rechtsklick eine Bemerkung hinzufügen können.
- Ich möchte auch ganze Gruppen als Mangel eintragen und eine Bemerkung hinterlassen können.
- In der Meldermatrix sollen die einzelnen Melder mit dem Symbol ihres Meldertyps dargestellt werden.
- Unter der Meldermatrix möchte ich Zusammenfassungen über die geprüften und offenen Melder (auch nach Typ) und Primärleitungen.
- Die Meldermatrix möchte ich frei filtern können.“

## Umsetzung
| Punkt | Umsetzung | Wo |
|---|---|---|
| Vorauswahl | „Klick setzt: …“ entfällt in Wartung und Inbetriebnahme/Meldertausch. Alle Ergebnisse stehen im Menü (Rechtsklick, am Handy lange drücken, Menütaste der Tastatur). | `pruefung.js`, `ibn.js`, `matrixmenue.js` |
| Klickfolge | geprüft → Mangel → nicht möglich → offen; „nicht prüfpflichtig“ (nur Menü, nur Wartung) → offen; „erneut prüfen“ → geprüft | `melderpruefung.js: naechstes` |
| Kommentar über das Menü | „Mangel …“ öffnet die Mangelaufnahme (Beschreibung, Art, Foto) wie bisher; „Prüfen nicht möglich …“ fragt nach einer Bemerkung | `pruefung.js: melderErgebnis` |
| Klick ohne Fenster | Kein Dialog. Bemerkung nachträglich über „Bemerkung …“; bei einem Mangel heißt der Punkt „Mangel beschreiben …“ und öffnet die Mangelaufnahme | `pruefung.js: melderBemerkung` |
| Ganze Gruppe | „⋯“ am Gruppenkopf (oder Rechtsklick / lange drücken auf den Kopf): alle offenen geprüft · Mangel … · nicht möglich … · nicht prüfpflichtig · zurücksetzen | `pruefung.js: gruppeErgebnis` |
| Symbole | Zelle = Symbol des Meldertyps (BHE) auf weißem Grund, darunter Nummer und Zeichen des Stands; in allen vier Matrizen (Wartung, Inbetriebnahme Prüfung und Anlage, Anlagentechnik) | `meldermatrix.js: zelleInhalt` |
| Zusammenfassungen | Zwei Tabellen unter der Matrix: nach Meldertyp und nach Primärleitung – Melder, geprüft, Mangel, nicht prüfbar, (früher im Jahr), offen, mit Summe; folgen dem Filter | `melderpruefung.js: auswertung`, `meldermatrix.js` |
| Filter | Freitext (Gruppe „3“, „1-5“, Melder „3/2“, Typ, Ort, Text der Gruppe, Bemerkung) plus Auswahl Stand, Meldertyp, Primärleitung; „Filter löschen“. Bleibt beim Abhaken bestehen. | `melderpruefung.js: passt`, `meldermatrix.js` |

## Festlegungen (nicht ausdrücklich vorgegeben – bitte bestätigen oder korrigieren)
**Bestätigt am 15.12.2026** (Festlegungen 1–8, vom Auftraggeber).

1. **Mangel per Klick** legt den Mangel nicht sofort an (sonst entstünde er schon beim Durchklicken zu „nicht möglich“), sondern **beim Abschließen** aus der Matrix: Text „MG x / Melder y: <Bemerkung>“ bzw. „… Mangel bei der Wartung“. Über das Menü beschriebene Mängel sind sofort angelegt; es entsteht kein zweiter.
2. **Ganze Gruppe mit Mangel:** ein Mangel für die Gruppe (Bezug Gruppe), alle ihre Melder tragen „Mangel“ und die Beschreibung als Bemerkung. Einzelne Mängel dieser Prüfung an Meldern der Gruppe gehen darin auf. Tragen alle Melder einer Gruppe per Klick „Mangel“ mit gleicher Bemerkung, entsteht beim Abschließen ebenfalls nur ein Mangel für die Gruppe.
3. **Weiterklicken von „Mangel“:** Ein in dieser Prüfung über das Menü aufgenommener Mangel wird ohne Rückfrage zurückgenommen (Status „gelöscht“, Hinweis am Bildschirmrand) – bisher kam eine Frage.
4. **Bemerkung** bleibt beim Weiterklicken am Melder, solange ein Ergebnis eingetragen ist; „offen“ entfernt sie.
5. **„nicht prüfpflichtig“** gibt es weiter (nur Wartung), aber nur im Menü – nicht in der Klickfolge.
6. **Inbetriebnahme:** neu ist „nicht möglich“. Ein neuer oder getauschter Melder mit „nicht möglich“ gilt beim Abschluss weiter als nicht geprüft (wie bisher jeder Melder ohne „geprüft“).
7. **Protokolle:** Tabelle „Melder · Ergebnis · Bemerkung“ für alle Melder mit Bemerkung und alle „Prüfen nicht möglich“ / „nicht prüfpflichtig“ (gleiche Angaben einer Gruppe in einer Zeile).
8. **Zusammenfassung folgt dem Filter** (Überschrift nennt „gefiltert: n von m Meldern“); die Kennzahlen über der Matrix zählen immer alle Melder.
9. ~~Nicht geändert: Entwurf unter Inbetriebnahme › Anlage~~ – Antwort vom 13.12.2026: „genau so übernehmen“. Klick: in Umbau → getauscht → zurück in den Bestand; Menü mit diesen Ständen; „⋯“ für die ganze Gruppe. Festlegung: Beim Meldertausch sind es damit zwei Klicks bis „getauscht“ (oder ein Rechtsklick).
10. Antwort vom 13.12.2026: „Doppelboden und ZB sind dasselbe“ – Lage am Melder nur noch ZD/ZB; alte Angaben „db“ werden als ZB gelesen (nicht umgeschrieben, bis der Melder gespeichert wird).

## Tests
- `tests/melderpruefung_test.mjs` (rein): Klickfolge, Filter, Zusammenfassung, Mängel aus der Matrix, Protokollzeilen.
- `tests/browser_melderpruefung.py [wartung|gruppe|filter|ibn|anlage]`.
- Angepasst: `browser_ablauf.py` (Mangel über das Menü und per Klick bis zum Abschluss), `browser_pruefung2.py` (Zelle mit Symbol).
