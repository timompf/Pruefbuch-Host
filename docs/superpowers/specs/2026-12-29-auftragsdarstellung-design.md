# Darstellung der Aufträge – Entwurf (29.12.2026)

**Auftrag (Timon):** Darstellung der Aufträge und alles darin prüfen und für einen guten Ablauf und intuitive Bedienung optimieren. Sechs Vorschläge vorgelegt und angenommen, mit zwei Änderungen: kein Material in den Kopfdaten der Übersicht; Notizen als eigener Punkt direkt beim Auftrag.

**Unverändert:** Symbole, Melder-Matrix, Prüfpunkte, Anlagentechnik, Wartungsfelder, Farben und Form, Leiste links, „Abschnitte ›“ am Handy.

## 1 Ein Stand, klare Knöpfe, geordneter Abschluss
- Namen und Farben nur in `kette.js`: geplant grau, läuft blau, pausiert gelb, fertig grün; Auftrag zusätzlich fertig gemeldet, abgeschlossen. Rot nur für überfällig, dringend, Mangel.
- „Arbeiten“ läuft, solange Nachweise oder Aufgaben ohne eigenen Schritt offen sind.
- „Zeit starten / pausieren / fortsetzen“ ist eine Nebenaktion.
- Abschluss: „Noch n Punkte offen“, Gruppen „Schritte“ und „Aufgaben, Nachweise, Termine“, je Zeile ein Knopf, Erledigtes eingeklappt. Hauptaktion „Fertig melden“, solange etwas offen ist; das Büro kann „Trotzdem abschließen …“. Nichts ist gesperrt.

## 2 Übersicht
„Als Nächstes“ mit „Weiterarbeiten“, Einsatzdaten, sechs Kacheln, Tabelle aller Schritte, Auftragsdaten eingeklappt. Welcher Schritt dran ist, entscheidet `aktuellerSchritt()` in `heute.js` (wie in „Mein Bereich“).

## 3 Auftragsliste
Je Auftrag eine Zeile, Verwaltung unter „⋯“, am Handy Karten; der Knopf „Filter“ zeigt Stand und Techniker.

## 4 Schritte
- Kopf am PC einzeilig; Kunde und Techniker im Hinweistext und hinter „Kunde“.
- Prüfpunkte im Auftrag: Abschnitt oben wählen statt Seitenleiste (nie drei Spalten).
- Notizen: Abschnitt `#/auftrag/<id>/notizen` für alle Einträge; „Gehört zu“ wählt Auftrag oder Schritt. Alte Adressen (`…/phase-<id>/notizen`, `…/bemerkungen`) führen dorthin. Der Knopf im Schrittkopf bleibt, ebenso „Bemerkungen fürs Protokoll“ im Bericht. „Intern“ statt „nur für mich“ (Vorgabe Timon, 29.12.2026): siehe Nachtrag in `2026-12-29-notizen-schritte-design.md`.

## 5 Zeiten und Material am Handy
Eine Buchung = eine Zeile, Haken 44 × 44 px, Einzelheiten und Löschen im Dialog.

## 6 Tastatur, Vorlesen, Tippflächen
Fokus nach dem Seitenwechsel am neuen Inhalt, Fenstertitel je Seite, „Zum Inhalt“ hinter die Leiste, Tippflächen 44 px.

## Später möglich
Dialog „Auftrag bearbeiten“ (44 Felder) gliedern.
