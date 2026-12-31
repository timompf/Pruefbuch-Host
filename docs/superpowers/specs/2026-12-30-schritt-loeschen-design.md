# Schritte im Auftrag löschen (30.12.2026)

**Auftrag:** „Ich möchte Schritte im Auftrag löschen können, falls sie falsch angelegt wurden.“

## Ausgangslage
- Haken weg unter „Auftrag bearbeiten › Schritte“ strich nur den Schritt; der Vorgang blieb und erschien sofort wieder.
- „Einsatz löschen“ löschte nur den Vorgang; der Schritt blieb als „nicht verfügbar“ stehen.
- Geplante und laufende Inbetriebnahmen und Meldertausche ließen sich im Auftrag gar nicht löschen.

## Wege
| Weg | Bewertung |
| --- | --- |
| **Vorgang und Schritt gemeinsam in den Papierkorb, Verbundenes bleibt am Auftrag** (gewählt) | nichts geht verloren, rückgängig machbar |
| Alles Verbundene mitlöschen | Stunden, Material und Fotos wären weg |
| Schritt nur ausblenden | der Vorgang bliebe in Listen, Statistik und Abschluss |

## Verhalten
- **Stellen:** „⋯“ › „Schritt löschen …“ im Schritt; Haken weg in „Auftrag bearbeiten“ (Rückfrage sofort, gelöscht wird beim Speichern).
- **Bleibt am Auftrag:** Buchungen, Zeiten vor Ort, Berichtseinträge, Aufgaben, Termine, interne Notizen, Anhänge. **An der Anlage:** Mängel.
- **Gesperrt:** abgeschlossen oder in Revision, Dokumente im Schritt, Abschluss angefragt (für Techniker), Auftrag abgeschlossen.
- **Wer:** Recht „Aufträge anlegen und ändern“. Techniker ohne dieses Recht: nur selbst ergänzte Einsätze.
- **Interner Auftrag mit nur diesem Einsatz:** geht mit; gesperrt, solange Buchungen oder Anhänge daran hängen.
- **Ohne Verbindung** im Browser: Anhänge lassen sich nicht prüfen, deshalb Meldung statt Löschen. Geplante Schritte ohne Vorgang gehen immer.
- **Abschluss:** Ein gelöschtes Protokoll wird nicht mehr verlangt, wenn sein Schritt gelöscht ist.

## Aufbau
`web/js/schrittloesen.js` (Regeln, ohne Imports), `web/js/schrittloeschen.js` (Rückfrage und Ablauf).
