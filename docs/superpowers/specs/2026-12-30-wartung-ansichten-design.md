# Wartung und übrige Vorgänge angleichen – Entwurf

Auftrag Timon, 30.12.2026: „Prüfe alles für die Wartungsansichten und für andere ebenfalls nochmal.“ Baut auf `2026-12-30-ibn-ansichten-angleichen-design.md` auf. Dessen Entscheidung „oben über den Punkten wählen“ gilt damit auch für die Wartung.

## Befund (49 Ansichten, PC und Handy)
1. **Wartung und Inspektion** zeigen Auftragsleiste, Prüfschritte und Inhalt als drei Spalten. Die Vorgabe lautet: nie drei Spalten.
2. **Offene Punkte** fehlen in der Auftragsleiste bei Wartung, Inspektion und Aufschaltung.
3. **Anlagenänderung:** „Anlage“ und „Abschluss“ stehen blass unter dem Trennstrich, „Dokumente“ darüber. Mängel und Dokumente liegen je nach Vorgang mal über, mal unter dem Strich.
4. **Handy, „‹ ›“:** In den Prüfpunkten der Inbetriebnahme überspringen die Tasten alle Abschnitte bis auf den ersten.

## Lösung
- **Ein Baustein** für die Wahl oben (`abschnittWahl()` in `web/js/auftragsnav.js`): ‹ Auswahl ›, daneben der Fortschritt. Inbetriebnahme und Wartung nutzen ihn; die Spalte „Schritte“ entfällt.
- **Leiste:** „Prüfschritte · 56 offen“ ist die Summe aller Prüfschritte, „Abschluss · 1 offen“ zählt Anlagenzustand und Pflichtangaben, „Checkliste · 28 offen“ zählt bei der Aufschaltung. Übergabe und Unterweisung zählen nicht: Dort sind die Punkte vorangehakt, Abgewähltes ist Absicht. Die Zahlen folgen beim Ausfüllen ohne Neuzeichnen.
- **Reihenfolge überall gleich:** oben die Arbeit (Angaben, Prüfen, Mängel, Abschluss), unter dem Strich Pläne und Dokumente. Beim reinen Einsatz bleibt der Bericht vorn, weil er die Arbeit ist.
- **„‹ ›“ und Wischen am Handy** blättern erst durch die Wahl oben, dann in der Leiste weiter.

## Verworfen
- **Prüfschritte einzeln in die Auftragsleiste:** bis zu sieben Einträge mehr je Wartung; im Auftrag mit mehreren Vorgängen wird die Leiste zu lang.
- **Nur die Spalte schmaler machen:** bleibt dreispaltig, die Melder-Matrix verliert weiter Breite.

## Nicht geändert
Melder-Matrix, Prüfpunkte und Wartungsfelder selbst, Adressen (`#/pruefung/<id>/<schritt>`), Daten und Protokolle.
