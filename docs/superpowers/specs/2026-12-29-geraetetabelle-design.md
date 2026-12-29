# Geräte wie im Geräteverzeichnis erfassen – Prüfpunkte folgen den Geräten

Auftrag Timon, 29.12.2026: Geräte an der Anlage und in Aufträgen in einer Tabelle wie im Geräteverzeichnis eintragen; eine Eingabe filtert die Auswahl der anderen Spalten. Die Liste wird der erste Reiter der Anlagendaten. Geräte blenden Prüfpunkte aus oder ergänzen Entsprechendes an anderer Stelle. Ausgeblendete Punkte bleiben in der Prüfung einblendbar, sonst stehen sie im Protokoll als „Nicht vorhanden“. Baut auf `2026-12-29-anlage-anlegen-design.md` auf.

## Entscheidungen
1. **Eingabezeile am Kopf der Tabelle** in denselben Spalten: Art · Hersteller · Typ · Bezeichnung · Anzahl · VdS-Nummer. Reihenfolge frei. Ein gewählter Typ füllt die übrigen Felder; von selbst Gefülltes weicht einer neuen Wahl, von Hand Eingetragenes bleibt. Freie Angaben sind erlaubt. Regeln: `web/js/geraetewahl.js`.
2. **Handy:** „＋ Gerät“ öffnet den Dialog; Art, Hersteller und Typ öffnen eine Auswahl über die ganze Höhe mit Suche. Einträge zweizeilig, mindestens 44 px.
3. **Reihenfolge der Treffer:** Ohne gewählten Hersteller stehen Typen vom Hersteller der Zentrale vorn.
4. **„Geräte“ zuerst**, in der Anlagentechnik und im Vorgang; nur der Meldertausch öffnet weiter bei den Meldern. Hat ein Anlagentyp eine eigene Prüfliste „Geräte“ (z. B. RWA), heißt der Reiter „Geräteaufstellung“.
5. **Prüfpunkte** (`web/js/punktgeraete.js`, nur BMA): Je Regel ein Gerät und seine Punkte in Wartung und Inbetriebnahme. Eine Regel greift erst, wenn aus ihrer Gruppe (Feuerwehrperipherie, Signalgeber, Sondermelder) etwas erfasst ist oder „Keine vorhanden“ gesetzt ist (Feld `glk_<gruppe>`). So verschwindet bei Altbestand ohne Geräteliste nichts.
6. **In der Prüfung einblenden:** Feld `pe_<punkt>` an der Prüfung; die Geräteliste bleibt unverändert. Beantwortete Punkte bleiben immer sichtbar.
7. **Ergänzungen:** Zentrale → internes Netzteil (`netz[].zentrale`), beim Löschen der Zentrale geht es mit, solange es leer ist. Weitere Zentrale → nächste Nummer. ÜE → Übertragung der Anlage. Von Hand gemerkte „Nicht vorhanden“ entfallen, sobald das Gerät in der Liste steht.
8. **Vorgang:** alles bleibt im Entwurf (`el_geraeteliste_<id>`, `el_netz_<id>`, `glk_<gruppe>`) und geht beim Abschluss in die Anlage.

## Verworfen
- **Alle Zellen der Tabelle direkt bearbeitbar:** widerspricht „ein Klick zeigt, er bearbeitet nicht“ und macht versehentliche Änderungen leicht.
- **Prüfpunkte ohne jede Geräteliste ausblenden:** Leere Liste heißt nicht „nichts vorhanden“.

## Prüfung der gesamten Oberfläche (29.12.2026)
43 Seiten, PC (1300 px) und Handy (390 px), hell und dunkel, mit axe-core (WCAG 2.1 A/AA) und Durchsicht der Bilder. Keine Seite ragt über den Rand.

| Befund | Schwere | Stand |
|---|---|---|
| Typauswahl begann mit fremden Herstellern | mittel | behoben |
| Neue Zeile rot hinterlegt, wirkte wie ein Fehler | mittel | behoben (grün) |
| Handy: „＋ Gerät“ stand als letzter von vier Knöpfen | mittel | behoben |
| „Nicht vorhandene Prüfpunkte“: langer Text, gleicher Knopf in jeder Zeile | gering | behoben |
| Techniker-Auswahl der Termine ohne Namen für Vorlesehilfen | hoch | behoben |
| Handy: Name der Zeile „Abschnitte“ wich vom sichtbaren Text ab | mittel | behoben |
| Kontrast der kleinen Beschriftung in den Wartungsfeldern Q1 bis Q4 (4,37:1 hell, 4,05:1 dunkel, nötig 4,5:1) | mittel | behoben, freigegeben am 29.12.2026 |
| Knöpfe je Meldegruppe am Handy 34 px hoch statt 44 px | gering | bleibt so, Entscheidung des Auftraggebers vom 29.12.2026 |
| Notdienst: Name des Dienstes für Vorlesehilfen weicht vom sichtbaren Text ab | gering | offen |
