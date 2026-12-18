# Befunde vom 18.12.2026 – Teil A: Bedienbarkeit (Prüfbuch 1.16.0)

Stand: 18.12.2026 · geprüft: `Pruefbuch-Host` main (Release 1.16.0, e0797ef), `Pruefbuch-android` main (1a9d2b4)

## Wie geprüft wurde

- Programm lokal gestartet (Testserver aus `tests/ibn_helfer.py`, erfundene Daten), in Chrome bei **390 px (Handy)** und **1366 px (PC)** durchgeklickt.
- Abläufe: Mein Bereich → Wartung starten → Prüfschritte → Mangel → Abschluss → Unterschrift; Kunde/Objekt/Anlage anlegen; Auftrag anlegen, Phase, Starten/Pausieren, Zeiten, Material, Aufgaben; Einsatz; Inbetriebnahme-Start; Termine.
- Jeder Befund am Bildschirm gesehen oder im Code belegt (Datei in Klammern). Maßstab: `docs/VORGABEN.md` und Nielsens 10 Regeln.
- **Nicht geprüft:** echtes Android-Gerät, Editoren (Plan, Blockschaltbild, Dokumente), Importe, Kopplung, Einstellungen im Detail, Farbkontraste. Reifegrad laut Skill: L0 (kein DESIGN.md) – `docs/VORGABEN.md` diente als Regelwerk.

**Befunde Teil A: 33** (P0: 0 · P1: 8 · P2: 18 · P3: 7) – vom Auftraggeber am 18.12.2026 zur Kenntnis genommen und festgehalten; Nr. 18 ist zurückgestellt (siehe dort). Teil B (Ablauf der Aufträge) steht in `2026-12-18-ablauf-auftraege.md`. · Aufwand: S = klein, M = mittel, L = groß

---

## Was gut funktioniert

1. **Melder-Matrix**: ein Tipp schaltet geprüft → Mangel → nicht möglich, „alle ✓“ je Gruppe, Legende direkt darüber. Schnellste Stelle im Programm – Vorbild für die Prüfpunkte.
2. **Starten / Pausieren** schreibt die Zeit vor Ort selbst mit und schlägt beim Pausieren die Stunden (auf 0,25 h gerundet) vor.
3. **Abgleich-Marke** oben links zeigt den Zustand immer; lange drücken führt zur Diagnose.
4. **Auswahl mit Suche und „＋ Neu: Anlage anlegen“** (Vorgabe „direkt neu anlegen“) ist in den Auswahldialogen umgesetzt.
5. **Abschlussfrage** nennt offene Punkte und die Folgen („Protokoll unveränderlich, Mängel werden angelegt“) vor dem Bestätigen.
6. **Karten mit festem Raster** in der Übersicht am Handy sind gut lesbar; „Alle offenen: Geprüft“ je Block spart Tipparbeit.

---

## P0 – Blocker

Keine.

## P1 – Wesentlich (zuerst angehen)

| # | Ort | Befund | Aufw. | Verbesserung |
|---|-----|--------|-------|--------------|
| 1 | Vorgang am Handy (Wartung, IBN, Einsatz) | **Drei Reiterleisten übereinander**, jede mit eigenem „Mehr ▾“ (Auftrag · Phase · Prüfschritt), dazu Titel, Starten-Knopf und Phasenkarte. Der Inhalt beginnt erst bei etwa 550 von 844 px Bildschirmhöhe. | L | Bei internem Auftrag die Auftragsleiste weglassen (Bericht/Zeiten/Material in „⋯“). Phasenkarte auf eine Zeile kürzen. Prüfschritte als Fortschrittszeile „2 / 5 Prüfpunkte ‹ ›“ statt dritter Leiste. |
| 2 | Wartung › Prüfschritte | **Abschluss liegt am Handy in „Mehr ▾“**, und der letzte Schritt (Steuergruppen) hat nur „← Zurück“ (`pruefung.js:98`). Der Ablauf endet in einer Sackgasse. | S | Letzter Schritt bekommt „Weiter → Abschluss“. „Abschluss“ als sechsten Schritt in die Schrittfolge aufnehmen. |
| 3 | Wartung › Prüfpunkte | Je Prüfpunkt eine **Auswahlliste mit 9 Werten plus immer sichtbares Bemerkungsfeld** – 53 Punkte, Seite 10 000 px lang, je Punkt mindestens zwei Tipps. | M | Wie die Melder-Matrix: drei Knöpfe je Punkt (✓ geprüft · ✗ Mangel · – entfällt), seltene Werte hinter „…“. Bemerkung erst bei Mangel oder auf Tipp. **Entscheidung 18.12.2026: nicht übernehmen** – die Auswahlliste an den Prüfpunkten bleibt. |
| 4 | Untere Leiste am Handy | „‹ Aufgaben · Dokumente ›“ **blättert die Auftragsreiter**, nicht die Prüfschritte. Mitten in der Wartung führt der Daumenknopf weg vom Ablauf; „Weiter →“ steht dagegen am Seitenende. | M | In einem laufenden Vorgang zeigt die Leiste „← Zurück · Weiter →“ der Schritte (und zuletzt „Abschließen“). Sonst Leiste weglassen. |
| 5 | Mein Bereich | **Nur Verweise, keine Handlung**: kein „Fortsetzen“, kein „Wartung starten“, kein QR-Scan, kein „＋ Neu“. Laufender Vorgang steht erst an dritter Stelle. Fällige Wartung → Start braucht 3 Tipps über die Anlagenseite. | M | Oben Karte „Weiterarbeiten“ mit Fortsetzen/Pausieren. In „Fällige Wartungen“ je Zeile „Starten“. Kopfzeile mit „QR scannen“ und „＋ Neu“ (Einsatz, Auftrag, Termin). |
| 6 | Alle Dialoge, Android | **Zurück-Taste bei offenem Dialog**: die Seite dahinter wechselt, der Dialog bleibt stehen (getestet: Unterschrift offen, Zurück → Reiter „Kopfdaten“ hinter dem Dialog). Nur das Hauptmenü fängt Zurück ab (`app.js:322`, `kern.js:92`, `MainActivity.kt:55`). | S | Beim Öffnen eines Dialogs einen Verlaufseintrag setzen wie beim Menü; Zurück schließt dann den Dialog (bei Eingaben mit Rückfrage). |
| 7 | Ganzes Programm | **Keine übergreifende Suche und keine Kunden- oder Objektliste.** Die „Übersicht“ listet nur Anlagen (ohne Wartungsvertrag nur über einen Filter); ein Kunde oder Objekt ohne Anlage ist nur über Auswahldialoge erreichbar. Suchzeit war als Zeitfresser genannt. | M | Suchfeld im Kopf (Kunde, Objekt, Anlage, Auftragsnummer, Ansprechpartner). „Übersicht“ mit Umschalter Anlagen · Kunden · Objekte. |
| 8 | Anlage | **Laufender Vorgang ist an der Anlage unsichtbar.** Der Knopf heißt weiter „Wartung / Inspektion starten“; erst nach dem Tipp kommt die Meldung „läuft schon – wird geöffnet“ (`pruefung.js:50`). „Letzte Prüfung: keine“. | S | Läuft etwas: Knopf „Wartung fortsetzen“ plus Kachel „Läuft seit … (Techniker)“. |

## P2 – Reibung (danach)

| # | Ort | Befund | Aufw. | Verbesserung |
|---|-----|--------|-------|--------------|
| 9 | Wartung starten | Startdialog fragt Art, Jahr, Quartal, Tag, Techniker – **Schritt 1 „Kopfdaten“ zeigt dieselben Felder noch einmal**. | S | Dialog streichen: ein Tipp startet mit Vorschlagswerten und öffnet Kopfdaten. Oder Kopfdaten nur noch mit ÜE-Abmeldung und Zählerstand. |
| 10 | Vorgang ohne Auftrag | Seitentitel ist **„Auftrag IA26516001 Wartung“**; Kunde und Objekt stehen klein darunter. Vorgabe: interner Auftrag „mindestens im Hintergrund“. | S | Titel bei internem Auftrag: „Wartung Q4/2026 · Musterbau Halle“. Auftragsnummer in die Übersicht. Pfad „Übersicht › Anlage › Wartung“. |
| 11 | Statuswörter | Laufende Phase trägt die Marke **„offen“**, Mein Bereich sagt „läuft“, der interne Auftrag „Laufzettel erstellt“. | S | Eine Wortliste für alle Vorgänge: geplant · läuft · pausiert · abgeschlossen. Auftragsstand getrennt davon benennen. |
| 12 | Wartung abschließen | **Stunden werden nur beim Pausieren abgefragt**, nicht beim Abschließen. Ergebnis: Zeile mit ⚠ „Stunden fehlen“. | S | Dieselbe Stundenfrage auch beim Abschließen (`vorortui.js:82`). |
| 13 | Wartung | **Mängel an drei Stellen**: Reiter „Mängel“, Ergebnis am Prüfpunkt, Textfeld „Neue Mängel (je Zeile einer)“ im Abschluss. **Bemerkungen an vier**: je Prüfpunkt, Reiter „Bemerkungen“, Reiter „Notizen“, Feld im Abschluss. | M | Ein Knopf „＋ Mangel“ in der unteren Leiste, überall derselbe Dialog. Abschluss zeigt nur die Liste. Notiz und Bemerkung in einem Reiter mit Schalter „fürs Protokoll“. |
| 14 | Abschluss | **„Noch offen“ ist reiner Text** (`pruefung.js:551`); „Kopfdaten: 3 offen“ sagt nicht, was fehlt. | S | Jeder Punkt als Verweis auf Schritt und Feld; fehlende Felder dort markieren. |
| 15 | Unterschrift | Querformat ohne Überschrift: nicht erkennbar, wer wofür unterschreibt. Überspringen nur über „Abbrechen“; **„Löschen“** meint „Feld leeren“. | S | Titelzeile „Unterschrift Prüfer · Wartung Musterbau Halle“. Knöpfe „Später“, „Neu zeichnen“, „Unterschreiben“. |
| 16 | Einsatz / Instandsetzung | **„Abschließen“ steht ganz oben** vor allen Eingaben, direkt neben „Löschen“; bei der Wartung steht es am Ende. Darüber noch der Block „Folgeschritte“. | S | Reihenfolge wie die Arbeit: Angaben → Mängel → Unterschrift → Abschließen. „Löschen“ und „Folgeschritte“ in „⋯“. |
| 17 | Auftrag ↔ Phase | **Gleiche Namen auf zwei Ebenen**: Übersicht/Überblick, Bericht/Bericht, Dokumente/Dokumente/Dokumentation, Pläne/Pläne. | S | Phasenreiter eindeutig benennen (z. B. „Einsatzbericht“) oder Auftragsreiter in der Phase ausblenden (siehe 1). |
| 18 | Wartung und Auftrag | Wartungen laufen in der Regel **ohne Auftrag nach Vertrag** (Vorgabe 18.12.2026) – der interne Auftrag im Hintergrund ist dafür richtig. Als **Ausnahme** fehlt die Zuordnung beim Start: „＋ Phase“ bietet Wartung nicht an (`auftragsbuch.js:56`), der Startdialog hat kein Feld „Auftrag“; nachträglich geht es über „Bearbeiten“ des internen Auftrags. | S | Zurückgestellt. Wenn gebaut: nur als Zusatzweg („Wartung / Inspektion“ in „＋ Phase“), der normale Start bleibt ohne Auftragsfrage. |
| 19 | Vorgänge (Liste) | Reiter: Aufträge, Instandsetzung, Inbetriebnahme, Abnahme/SV, Übergabe/Unterweisung, **Klärung** – aber **keine Wartungen**. Klärung gehört zum Kundenimport. | S | Reiter „Wartungen“ ergänzen (oder ein Filter „Art“ statt Reiter). „Klärung“ zur Übersicht bzw. zum Import. |
| 20 | Neuer Kunde / neue Anlage | **Ein Dialog mit 25 Feldern**; Kunde, Objekt, Ansprechpartner, Telefon und Anlage sind zusammen Pflicht, fehlende Angaben sollen als Wort „keine“ eingetippt werden. Kunde oder Objekt allein geht von hier nicht. | M | Drei Schritte mit „Weiter“, jeder Schritt einzeln speicherbar. Haken „kein Ansprechpartner“ statt „keine“. Telefon nicht Pflicht. |
| 21 | Auftrag anlegen | 18 Felder untereinander; **Auftragsnummer ist Pflicht und leer** (interne Aufträge bekommen sie selbst). | S | Nummer vorschlagen. Oben nur Anlage, Titel, Datum, Techniker; Rest unter „Weitere Angaben“. |
| 22 | Tippziele am Handy | **Alle Knöpfe 33–36 px hoch**, Verweise in Mein Bereich und Übersicht 19 px (nur der Text ist tippbar). Empfohlen sind mindestens 44 px. | S | Eine Änderung in `app.css`: Mindesthöhe 44 px für Knöpfe und Felder bei Fingerbedienung; ganze Listenzeile als Tippfläche (Vorgabe 16.12.). |
| 23 | Anlage › Übersicht | Je Karte **„Bearbeiten“ und „ändern“** nebeneinander (bearbeiten vs. anderen zuordnen). **„Kunde löschen“ und „Objekt löschen“** stehen auf der Seite der Anlage. | S | „ändern“ → „Anderen Kunden zuordnen“. Löschen nur auf der Kunden- bzw. Objektseite. |
| 24 | Eingabefelder | Vorgabe „klar getrennte Felder“ ist noch offen bei **„je Zeile einer“**: Techniker (`pruefung.js:157`), neue Mängel (`:541`), Standorte (`:128`), Bestandteile (`bsbeditor.js:338`), Auswahlwerte (`katalogeditor.js:122`). | S | Vorhandenen Feldtyp „mehrfach“ (`kern.js:230`) einsetzen; Techniker als Auswahl mit Suche. |
| 25 | Hauptmenü | Neun gleichrangige Einträge. **Kalender und Termine** sind dieselben Daten in zwei Menüpunkten; **„Übersicht“** sagt nicht, dass dort Kunden und Anlagen liegen. Am Handy jeder Wechsel über ☰. | M | Kalender + Termine zusammenlegen (Umschalter). „Übersicht“ → „Anlagen“ bzw. „Kunden & Anlagen“. Am Handy feste Fußleiste: Mein Bereich · Anlagen · Vorgänge · Kalender · Mehr. |
| 26 | Termin planen (Anlage) | **Jahr und Quartal sind Pflicht**, das Datum nicht. „＋ Termin“ im Kalender öffnet einen anderen Dialog. | S | Datum zuerst, Quartal daraus berechnen (änderbar). Ein Termindialog für beide Stellen. |

## P3 – Kleinigkeiten

| # | Ort | Befund | Aufw. | Verbesserung |
|---|-----|--------|-------|--------------|
| 27 | Anlage, Mein Bereich | Titel **„Brandmeldeanlage Brandmeldeanlage“**, wenn keine Bezeichnung vergeben ist; in Listen steht „Brandmeldeanlage (4711)“ vorn statt Kunde/Objekt. | S | Ohne Bezeichnung: Objektname als Titel, Typ einmal als Zusatz. In Listen Kunde/Objekt zuerst. |
| 28 | Auftrag › Übersicht | **„Fahrzone“ steht zweimal** („2 (aus Kunde)“ und „2“). | S | Eine Zeile. |
| 29 | Mein Bereich | Überfällige Wartung erscheint in „Dringend“ **und** in „Meine fälligen Wartungen“. | S | Überfällige nur in „Dringend“. |
| 30 | Errichtung | Phase ist entfallen, aber Texte nennen sie noch („Errichtung mit Montageplanung“ an Anlage › Vorgänge; `EARTEN` in `einsatz.js:16`). | S | Texte bereinigen; Altbestand weiter als „Errichtung (alt)“ zeigen. |
| 31 | Inbetriebnahme starten | Hinweis für Entwickler im Dialog: „Prüfpunkte … fachlich noch nicht freigegeben und nicht gegen die Normtexte geprüft“. | S | In Einstellungen › Checklisten verschieben. |
| 32 | Name | Oberfläche heißt **„BMA Servicebuch“**, Projekt und Repositorys „Prüfbuch“. | S | Einen Namen festlegen (auch für EMA/SAA passend). |
| 33 | Vorgaben | `docs/VORGABEN.md` im Repository und die Vorgaben im Projekt weichen voneinander ab (im Repository fehlen „nur noch Auftragsansicht“ und „jeder Vorgang hängt an einem Auftrag“ vom 16.12.). | S | Abgleichen, eine Datei als Quelle. |

---

## Vorschlag zur Reihenfolge

1. **Paket „Wartung am Handy“** (Nr. 1–4, 9, 12, 14): größter Gewinn für den Techniker, alles in `pruefung.js`, `phasenteile.js`, `leiste.js`.
2. **Paket „Einstieg“** (Nr. 5, 7, 8, 25, 27): Mein Bereich mit Handlungen, Suche, laufende Vorgänge sichtbar.
3. **Paket „Sicherheit der Bedienung“** (Nr. 6, 15, 16, 22, 23): Zurück-Taste, Tippziele, Löschen-Knöpfe.
4. **Paket „Aufräumen“** (Rest): Begriffe, doppelte Stellen, Dialoge.

Vor der Umsetzung je Paket ein kurzer Entwurf unter `docs/superpowers/specs/` – Nr. 1, 4 und 25 ändern den Aufbau der Vorgangsseite und sollten vorher als Skizze abgestimmt werden.
