# Plan: Schaltflächen im Text (30.12.2026)

**Auftrag (Timon):** Das ganze Programm auf Schaltflächen prüfen, die in Texten auftauchen. Sie sollen nicht so groß erscheinen, dass ungleiche Zeilenabstände entstehen.

**Befund:** Rundgang über 117 Seiten (PC und Handy) und Durchsicht der Vorlagen in `web/js`: rund 30 Stellen. Ein Knopf im Satz ist am PC 26–32 px hoch, am Handy 44–50 px, die Textzeile 19–22 px.

**Regeln**
- Nebenaktion im Satz (höchstens eine je Satz): `.b.imtext`. Der Knopf bleibt als Knopf erkennbar (Rahmen, 7 px Rundung), ist aber nie höher als die Textzeile. Schrift mindestens `.8rem`.
- Tippfläche auf Handy und Touch-Tablet bleibt 44 px hoch: unsichtbare Fläche (`::after`), ohne Einfluss auf die Zeile.
- Mehrere Aktionen oder die Hauptaktion: eigene Zeile (`.knopfreihe.links`) unter dem Text.
- Wiederkehrende Listenzeilen: Knopf rechts in eigener Spalte (`ul.knopfspalte`).
- Unverändert: Prüfpunkte, Melder-Matrix und Symbole in Aussehen und Bedeutung.

## Schritte
- [x] **1. Prüfung (zuerst rot):** `zeilen(pg)` in `tests/layout_pruefer.py` meldet jeden Knopf, der im Textabsatz höher ist als die Zeile; zählt in `befunde()` und läuft damit im Rundgang `tests/browser_ueberlappung.py` über alle Seiten. `tests/browser_knopf_im_text.py` prüft Baustein, Tippfläche und seltene Zustände.
- [x] **2. Baustein** `.b.imtext` in `web/app.css`.
- [x] **3. Sätze mit einer Nebenaktion** auf `imtext` umstellen: Karte, Zum Vorgang, Auftrag öffnen, Foto des Zettels, Beleg ansehen, nachholen, anzeigen, Neu koppeln, Zurückziehen, Gelesen, PC wählen, Vorschlag verwerfen, Aufheben, übernehmen, An der Anlage ablegen, frühere Fassungen, 📖, doch ausblenden.
- [x] **4. Eigene Zeile:** interner Auftrag (zwei Aktionen), „Code anzeigen“ und „Kopplungscode anfordern“, „Ausgewählte per Mail“, Empfängervorschläge der Mail, „Mithören beenden“.
- [x] **5. Knopfspalte:** Termine ohne Datum, Dateien eines Schritts, Verlauf im Wiki, Wechsel im Notdienst.
- [x] **6. „← Zurück“ neben der Überschrift** der Editoren (Plan, Dokument, Blockschaltbild) statt in ihrer ersten Zeile, lange Überschriften brechen daneben um.
- [x] **7. Prüfung der ganzen Oberfläche** (Design, Bedienbarkeit, Barrierefreiheit), Befunde beheben oder in `docs/TODO.md` festhalten.
- [x] **8. Unterlagen:** `docs/VORGABEN.md`, `AENDERUNGEN.md`, `docs/TODO.md`; danach `bash tests/alle.sh --browser` und Pull Request.
