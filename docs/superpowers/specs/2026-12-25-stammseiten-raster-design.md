# Kunde, Objekt und Anlage: Kopf im Raster, Liste links und Einzelheiten rechts

Stand 25.12.2026, mit dem Auftraggeber (Timon) an Bildern abgestimmt: Kundenseite „gefällt mir gut“, Übersicht der Anlage „Wie die Kundenseite“ gewählt.

## Ziel
Jede der drei Seiten zeigt oben auf einen Blick, was hinterlegt und verknüpft ist. Adressen und Ansprechpartner stehen dort, wo sie hingehören, ohne große Lücken.

## Gemeinsamer Aufbau
- **Kopf im Raster:** links ein Block mit den wichtigsten Angaben (Anschrift, Telefon, E-Mail, Hinweis; an der Anlage Zentrale, Standort, Vertrag, Techniker, Nummer), daneben kleine Kacheln mit Zahl und kurzer Aufschlüsselung. Breites Fenster 6 Spalten, schmaler oder „Nebeneinander“ 4, Handy 2. Jede Zeile ist gefüllt.
- **Liste links, Einzelheiten rechts:** Auswahl links zeigt rechts alle Angaben. Am Handy und in der Ansicht „Nebeneinander“ klappen sie unter dem gewählten Eintrag auf (nie drei Spalten). Steht nur ein Eintrag zur Wahl, entfällt die Liste.
- Die Auswahl bleibt beim Neuzeichnen erhalten (nicht über einen Neustart).

## Kunde
Objekte links, rechts Anschrift, Hauptansprechpartner und Anlagen mit Wartungsfeldern. Weitere Adressen als Felder im Raster unter dem Kopf; am Handy stehen sie hinter den Objekten, damit Objekte oben bleiben (Entscheidung 18.12.2026). Ansprechpartner in den Gruppen „Beim Kunden“ und „Vor Ort an den Objekten“. Die Karte „Stammdaten“ entfällt, „Bearbeiten“ steht im Kopf, „Kunde löschen“ unter „⋯“.

## Objekt
Ansprechpartner in den Gruppen „Vor Ort“ und „Bei den Kunden“, darunter Anlagen und Kunden wie bisher, unten die geltende TAB. „Objekt löschen“ unter „⋯“ (bisher nur an der Anlage).

## Anlage
- Abschnitte (Übersicht, Anlagentechnik …) am PC als Reiterzeile über der Seite statt Leiste links, in allen Abschnitten gleich. Am Handy unverändert.
- „Objekt und Kunden“: Objekt, Vertragskunde und weitere Kunden des Objekts links; rechts Anschrift, Hinweis und die Ansprechpartner dieses Eintrags. Ein Kunde mit mehreren Rollen erscheint einmal.
- „Zuordnung ändern ▾“ bündelt Vertragskunde und Objekt. „QR-Kennung“ und „Anlage löschen“ unter „⋯“. Kunde und Objekt werden hier nicht mehr gelöscht, sondern auf ihrer eigenen Seite.
- Seltene Angaben stehen zugeklappt unter „Weitere Angaben zur Anlage“, die Zeile zeigt, was eingetragen ist.

## Unverändert
Wartungsfelder, Marken, Melder-Matrix und alle Dialoge. Keine neuen Datenfelder, keine Änderung am Server.

## Bausteine
`web/js/stammseite.js` (rein, ohne Imports): Kontakte vereinheitlichen, Aufschlüsselungen, Beteiligte der Anlage. `web/js/stammbausteine.js`: Kacheln, Adressfelder, Liste mit Einzelheiten.
